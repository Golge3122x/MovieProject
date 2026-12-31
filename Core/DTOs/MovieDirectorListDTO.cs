using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Core.DTOs
{
    public class MovieDirectorListDTO
    {
        public int DirectorID { get; set; }
        public int MovieID { get; set; }
        public string? FullName { get; set; }
        public string? PhotoPath { get; set; }
    }
}
